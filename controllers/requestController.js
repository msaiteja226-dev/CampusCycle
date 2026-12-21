const mongoose = require("mongoose");
const Listing = require("../models/Listing");
const Request = require("../models/Request");
const Transaction = require("../models/Transaction");
const {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} = require("../middleware/errorHandler");
const { isValidObjectId } = require("../middleware/validate");
const { parsePagination } = require("../utils/queryHelpers");

async function createRequest(req, res, next) {
  try {
    const allowedFields = ["offeredListing", "message"];
    const invalidFields = Object.keys(req.body || {}).filter(
      (k) => !allowedFields.includes(k)
    );
    if (invalidFields.length > 0) {
      throw new BadRequestError(`Unsupported fields: ${invalidFields.join(", ")}`);
    }

    const { offeredListing, message } = req.body || {};

    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      throw new NotFoundError("Listing not found");
    }

    if (listing.owner.equals(req.user._id)) {
      throw new ForbiddenError("You cannot request your own listing");
    }

    if (listing.status !== "available") {
      throw new ConflictError("Item is no longer available");
    }

    const existingPending = await Request.findOne({
      listing: listing._id,
      requester: req.user._id,
      status: "pending",
    });
    if (existingPending) {
      throw new ConflictError("You already have a pending request for this listing");
    }

    let offeredListingId = null;
    if (listing.type === "exchange") {
      if (!offeredListing || !isValidObjectId(String(offeredListing))) {
        throw new BadRequestError("A valid offeredListing is required for exchange requests");
      }
      if (String(offeredListing) === String(listing._id)) {
        throw new BadRequestError("Cannot offer the same listing in an exchange");
      }

      const offered = await Listing.findById(offeredListing);
      if (!offered) {
        throw new NotFoundError("Offered listing not found");
      }
      if (!offered.owner.equals(req.user._id)) {
        throw new ForbiddenError("You can only offer your own listing in an exchange");
      }
      if (offered.status !== "available") {
        throw new ConflictError("Offered listing is not available");
      }
      offeredListingId = offered._id;
    } else if (offeredListing !== undefined && offeredListing !== null) {
      throw new BadRequestError("offeredListing is only allowed for exchange requests");
    }

    if (message !== undefined && typeof message !== "string") {
      throw new BadRequestError("Message must be a string");
    }

    const created = await Request.create({
      listing: listing._id,
      requester: req.user._id,
      offeredListing: offeredListingId,
      message: message ? message.trim() : "",
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "Request submitted",
      data: { request: created },
    });
  } catch (err) {
    return next(err);
  }
}

async function getRequests(req, res, next) {
  try {
    const { direction = "all", status } = req.query;
    const { page, limit, skip } = parsePagination(req.query);

    const ownedListingIds = await Listing.find({ owner: req.user._id }).distinct("_id");

    let filter;
    if (direction === "incoming") {
      filter = { listing: { $in: ownedListingIds } };
    } else if (direction === "outgoing") {
      filter = { requester: req.user._id };
    } else if (direction === "all") {
      filter = {
        $or: [
          { requester: req.user._id },
          { listing: { $in: ownedListingIds } },
        ],
      };
    } else {
      throw new BadRequestError("Invalid direction filter (incoming, outgoing, all)");
    }

    if (status !== undefined && status !== "") {
      if (!Request.REQUEST_STATUSES.includes(status)) {
        throw new BadRequestError("Invalid status filter");
      }
      filter.status = status;
    }

    const [requests, total] = await Promise.all([
      Request.find(filter)
        .populate("listing", "title type price status owner")
        .populate("offeredListing", "title type status owner")
        .populate("requester", "name department year")
        .sort("-createdAt")
        .skip(skip)
        .limit(limit),
      Request.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Requests retrieved",
      data: {
        requests,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateRequestStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    if (!["accepted", "rejected", "cancelled"].includes(status)) {
      throw new BadRequestError("Status must be accepted, rejected, or cancelled");
    }

    const existingRequest = await Request.findById(req.params.id);
    if (!existingRequest) {
      throw new NotFoundError("Request not found");
    }

    const targetListing = await Listing.findById(existingRequest.listing);
    if (!targetListing) {
      throw new NotFoundError("Listing not found");
    }

    const isOwner = targetListing.owner.equals(req.user._id);
    const isRequester = existingRequest.requester.equals(req.user._id);

    if (!isOwner && !isRequester) {
      throw new ForbiddenError("Only request participants can update request status");
    }

    if (status === "rejected") {
      if (!isOwner) {
        throw new ForbiddenError("Only the listing owner can reject a request");
      }
      const rejected = await Request.findOneAndUpdate(
        { _id: existingRequest._id, status: "pending" },
        { $set: { status: "rejected" } },
        { new: true }
      );
      if (!rejected) {
        throw new ConflictError("Only pending requests can be rejected");
      }
      return res.status(200).json({
        success: true,
        message: "Request rejected",
        data: { request: rejected },
      });
    }

    if (status === "accepted") {
      if (!isOwner) {
        throw new ForbiddenError("Only the listing owner can accept a request");
      }
      if (existingRequest.status !== "pending") {
        throw new ConflictError("Only pending requests can be accepted");
      }

      const session = await mongoose.startSession();
      let acceptedRequest;
      try {
        await session.withTransaction(async () => {
          const reservedTarget = await Listing.findOneAndUpdate(
            { _id: existingRequest.listing, status: "available" },
            { $set: { status: "reserved" } },
            { new: true, session }
          );
          if (!reservedTarget) {
            throw new ConflictError("Item is no longer available");
          }

          if (existingRequest.offeredListing) {
            const reservedOffered = await Listing.findOneAndUpdate(
              { _id: existingRequest.offeredListing, status: "available" },
              { $set: { status: "reserved" } },
              { new: true, session }
            );
            if (!reservedOffered) {
              throw new ConflictError("Offered item is no longer available");
            }
          }

          acceptedRequest = await Request.findOneAndUpdate(
            { _id: existingRequest._id, status: "pending" },
            { $set: { status: "accepted" } },
            { new: true, session }
          );
          if (!acceptedRequest) {
            throw new ConflictError("Request is no longer pending");
          }

          const involvedIds = [existingRequest.listing];
          if (existingRequest.offeredListing) {
            involvedIds.push(existingRequest.offeredListing);
          }

          await Request.updateMany(
            {
              _id: { $ne: existingRequest._id },
              status: "pending",
              $or: [
                { listing: { $in: involvedIds } },
                { offeredListing: { $in: involvedIds } },
              ],
            },
            { $set: { status: "rejected" } },
            { session }
          );
        });
      } finally {
        await session.endSession();
      }

      return res.status(200).json({
        success: true,
        message: "Request accepted and item(s) reserved",
        data: { request: acceptedRequest },
      });
    }

    // status === "cancelled"
    if (existingRequest.status === "pending") {
      if (!isRequester) {
        throw new ForbiddenError("Only the requester can cancel a pending request");
      }
      const cancelledPending = await Request.findOneAndUpdate(
        { _id: existingRequest._id, status: "pending" },
        { $set: { status: "cancelled" } },
        { new: true }
      );
      if (!cancelledPending) {
        throw new ConflictError("Request can no longer be cancelled");
      }
      return res.status(200).json({
        success: true,
        message: "Request cancelled",
        data: { request: cancelledPending },
      });
    }

    if (existingRequest.status === "accepted") {
      const session = await mongoose.startSession();
      let cancelledAccepted;
      try {
        await session.withTransaction(async () => {
          cancelledAccepted = await Request.findOneAndUpdate(
            { _id: existingRequest._id, status: "accepted" },
            {
              $set: {
                status: "cancelled",
                handoverConfirmations: {
                  ownerConfirmedAt: null,
                  ownerConfirmedBy: null,
                  requesterConfirmedAt: null,
                  requesterConfirmedBy: null,
                },
              },
            },
            { new: true, session }
          );
          if (!cancelledAccepted) {
            throw new ConflictError("Request can no longer be cancelled");
          }

          // Release reserved item(s) only if not hidden by moderation
          await Listing.updateOne(
            {
              _id: existingRequest.listing,
              status: "reserved",
              hiddenByModeration: false,
            },
            { $set: { status: "available" } },
            { session }
          );

          if (existingRequest.offeredListing) {
            await Listing.updateOne(
              {
                _id: existingRequest.offeredListing,
                status: "reserved",
                hiddenByModeration: false,
              },
              { $set: { status: "available" } },
              { session }
            );
          }
        });
      } finally {
        await session.endSession();
      }

      return res.status(200).json({
        success: true,
        message: "Accepted request cancelled and non-moderated reservation released",
        data: { request: cancelledAccepted },
      });
    }

    throw new ConflictError("Request cannot be cancelled in its current state");
  } catch (err) {
    return next(err);
  }
}

async function confirmHandover(req, res, next) {
  try {
    const session = await mongoose.startSession();
    let resultPayload;

    try {
      await session.withTransaction(async () => {
        const request = await Request.findById(req.params.id).session(session);
        if (!request) {
          throw new NotFoundError("Request not found");
        }

        const listing = await Listing.findById(request.listing).session(session);
        if (!listing) {
          throw new NotFoundError("Listing not found");
        }

        const isOwner = listing.owner.equals(req.user._id);
        const isRequester = request.requester.equals(req.user._id);

        if (!isOwner && !isRequester) {
          throw new ForbiddenError("Only request participants can confirm handover");
        }

        if (request.status === "completed") {
          const existingTransaction = await Transaction.findOne({
            request: request._id,
          }).session(session);
          resultPayload = {
            message: "Handover already completed",
            request,
            transaction: existingTransaction,
          };
          return;
        }

        if (request.status !== "accepted") {
          throw new ConflictError("Only accepted requests can be confirmed");
        }

        if (listing.status === "hidden" || listing.hiddenByModeration) {
          throw new ConflictError("Cannot complete handover for a listing hidden by moderation");
        }

        const now = new Date();
        if (isOwner && !request.handoverConfirmations.ownerConfirmedAt) {
          request.handoverConfirmations.ownerConfirmedAt = now;
          request.handoverConfirmations.ownerConfirmedBy = req.user._id;
        }
        if (isRequester && !request.handoverConfirmations.requesterConfirmedAt) {
          request.handoverConfirmations.requesterConfirmedAt = now;
          request.handoverConfirmations.requesterConfirmedBy = req.user._id;
        }

        await request.save({ session });

        const bothConfirmed =
          Boolean(request.handoverConfirmations.ownerConfirmedAt) &&
          Boolean(request.handoverConfirmations.requesterConfirmedAt);

        if (!bothConfirmed) {
          resultPayload = {
            message: "Handover confirmation recorded",
            request,
            transaction: null,
          };
          return;
        }

        const transferredTarget = await Listing.findOneAndUpdate(
          {
            _id: listing._id,
            status: "reserved",
            hiddenByModeration: false,
          },
          { $set: { status: "transferred" } },
          { new: true, session }
        );
        if (!transferredTarget) {
          throw new ConflictError("Listing is not in a transferable reserved state");
        }

        if (request.offeredListing) {
          const transferredOffered = await Listing.findOneAndUpdate(
            {
              _id: request.offeredListing,
              status: "reserved",
              hiddenByModeration: false,
            },
            { $set: { status: "transferred" } },
            { new: true, session }
          );
          if (!transferredOffered) {
            throw new ConflictError("Offered listing is not in a transferable reserved state");
          }
        }

        const completedRequest = await Request.findOneAndUpdate(
          { _id: request._id, status: "accepted" },
          { $set: { status: "completed" } },
          { new: true, session }
        );
        if (!completedRequest) {
          throw new ConflictError("Request is no longer accepted");
        }

        const [transaction] = await Transaction.create(
          [
            {
              request: completedRequest._id,
              listing: listing._id,
              offeredListing: request.offeredListing || null,
              participants: [listing.owner, request.requester],
              type: listing.type,
              agreedPrice: listing.type === "sale" ? listing.price : 0,
              handoverConfirmations: {
                ownerConfirmedAt: completedRequest.handoverConfirmations.ownerConfirmedAt,
                ownerConfirmedBy: completedRequest.handoverConfirmations.ownerConfirmedBy,
                requesterConfirmedAt:
                  completedRequest.handoverConfirmations.requesterConfirmedAt,
                requesterConfirmedBy:
                  completedRequest.handoverConfirmations.requesterConfirmedBy,
              },
              completedAt: now,
            },
          ],
          { session }
        );

        resultPayload = {
          message: "Handover completed and transaction recorded",
          request: completedRequest,
          transaction,
        };
      });
    } finally {
      await session.endSession();
    }

    return res.status(200).json({
      success: true,
      message: resultPayload.message,
      data: {
        request: resultPayload.request,
        transaction: resultPayload.transaction,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createRequest,
  getRequests,
  updateRequestStatus,
  confirmHandover,
};
