const MAX_PAGE_SIZE = 50;
const DEFAULT_PAGE_SIZE = 10;

const SORT_MAP = {
  newest: "-createdAt",
  oldest: "createdAt",
  price_asc: "price -createdAt",
  price_desc: "-price -createdAt",
  title_asc: "title",
};

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePagination(query = {}) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);

  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1
      ? Math.min(rawLimit, MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

module.exports = {
  MAX_PAGE_SIZE,
  DEFAULT_PAGE_SIZE,
  SORT_MAP,
  escapeRegex,
  parsePagination,
};
