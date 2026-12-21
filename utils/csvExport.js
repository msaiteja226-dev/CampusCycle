const { Transform } = require("stream");

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Neutralize spreadsheet formula injection and apply RFC 4180 CSV escaping.
 */
function sanitizeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);

  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

function formatCsvRow(cells) {
  return `${cells.map(sanitizeCsvCell).join(",")}\r\n`;
}

function createTransactionCsvStream() {
  let headerWritten = false;
  const headerRow = formatCsvRow([
    "Transaction ID",
    "Completed At",
    "Type",
    "Agreed Price",
    "Listing Title",
    "Offered Listing Title",
    "Participants",
  ]);

  return new Transform({
    writableObjectMode: true,
    transform(tx, encoding, callback) {
      try {
        let output = "";
        if (!headerWritten) {
          output += headerRow;
          headerWritten = true;
        }

        const participantNames = Array.isArray(tx.participants)
          ? tx.participants.map((p) => p?.name || String(p)).join(" | ")
          : "";

        output += formatCsvRow([
          String(tx._id),
          tx.completedAt ? new Date(tx.completedAt).toISOString() : "",
          tx.type || "",
          tx.agreedPrice ?? 0,
          tx.listing?.title || "",
          tx.offeredListing?.title || "",
          participantNames,
        ]);

        callback(null, output);
      } catch (err) {
        callback(err);
      }
    },
    flush(callback) {
      if (!headerWritten) {
        this.push(headerRow);
        headerWritten = true;
      }
      callback();
    },
  });
}

module.exports = {
  sanitizeCsvCell,
  formatCsvRow,
  createTransactionCsvStream,
};
