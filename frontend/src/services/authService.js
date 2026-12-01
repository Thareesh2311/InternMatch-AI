import API from "./api";

export const registerUser = async (userData) => {
  const response = await API.post("/auth/register", userData);

  if (response.data.success && response.data.token) {
    localStorage.setItem("internmatch_token", response.data.token);
    localStorage.setItem(
      "internmatch_user",
      JSON.stringify(response.data.user)
    );
  }

  return response.data;
};

export const loginUser = async (credentials) => {
  const response = await API.post("/auth/login", credentials);

  if (response.data.success && response.data.token) {
    localStorage.setItem("internmatch_token", response.data.token);
    localStorage.setItem(
      "internmatch_user",
      JSON.stringify(response.data.user)
    );
  }

  return response.data;
};

export const getCurrentUser = async () => {
  const response = await API.get("/auth/me");
  return response.data.user;
};

export const logoutUser = () => {
  localStorage.removeItem("internmatch_token");
  localStorage.removeItem("internmatch_user");
};