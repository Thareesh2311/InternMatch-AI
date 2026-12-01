
import API from "./api";

export const getInternships = async (params = {}) => {
  const response = await API.get("/internships", {
    params
  });

  return response.data;
};

export const getInternshipById = async (id) => {
  const response = await API.get(`/internships/${id}`);

  return response.data.internship;
};


export const getRecommendedInternships = async (
  params = {}
) => {
  const response = await API.get(
    "/recommendations/internships",
    { params }
  );

  return response.data;
};
