
export const isObjectId = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{24}$/i.test(value);

export const escapeRegex = (value) =>
  value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

export const parsePagination = (query = {}) => {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 12);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 30
  ) {
    return null;
  }

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

export const parseSearch = (value) => {
  if (
    value === undefined ||
    value === ""
  ) {
    return "";
  }

  if (
    typeof value !== "string" ||
    value.length > 80
  ) {
    return null;
  }

  return value.trim();
};

export const isAllowedStatus = (value) =>
  [
    "Applied",
    "Shortlisted",
    "Interview",
    "Offered",
    "Rejected"
  ].includes(value);
