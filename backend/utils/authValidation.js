
const isObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistration(body) {
  if (!isObject(body)) {
    return {
      error: "Invalid registration data."
    };
  }

  const { name, email, password } = body;

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return {
      error: "Name, email and password are required."
    };
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (
    cleanName.length < 2 ||
    cleanName.length > 100 ||
    /[\u0000-\u001f\u007f]/.test(cleanName)
  ) {
    return {
      error: "Name must contain 2–100 valid characters."
    };
  }

  if (
    cleanEmail.length > 254 ||
    !EMAIL_PATTERN.test(cleanEmail)
  ) {
    return {
      error: "Please enter a valid email address."
    };
  }

  if (
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    return {
      error:
        "Password must be at least 8 characters, include upper/lowercase letters and a number, and be at most 72 UTF-8 bytes."
    };
  }

  return {
    value: {
      name: cleanName,
      email: cleanEmail,
      password
    }
  };
}

export function validateLogin(body) {
  if (!isObject(body)) {
    return {
      error: "Invalid login data."
    };
  }

  const { email, password } = body;

  if (
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return {
      error: "Email and password are required."
    };
  }

  const cleanEmail = email.trim().toLowerCase();

  if (
    cleanEmail.length > 254 ||
    !EMAIL_PATTERN.test(cleanEmail) ||
    !password ||
    password.length > 1024
  ) {
    return {
      error: "Invalid email or password."
    };
  }

  return {
    value: {
      email: cleanEmail,
      password
    }
  };
}
