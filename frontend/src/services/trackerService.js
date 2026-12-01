
import api from "./api";

export const getSavedIds = async () => {
  const response = await api.get(
    "/saved-internships/ids"
  );

  return response.data.ids;
};

export const getSavedInternships = async (
  params = {}
) => {
  const response = await api.get(
    "/saved-internships",
    { params }
  );

  return response.data;
};

export const saveInternship = async (
  internshipId
) => {
  const response = await api.post(
    "/saved-internships",
    { internshipId }
  );

  return response.data;
};

export const unsaveInternship = async (
  internshipId
) => {
  const response = await api.delete(
    `/saved-internships/${internshipId}`
  );

  return response.data;
};

export const getApplications = async (
  params = {}
) => {
  const response = await api.get(
    "/applications",
    { params }
  );

  return response.data;
};

export const recordApplication = async (
  internshipId
) => {
  const response = await api.post(
    "/applications",
    {
      internshipId,
      confirmApplied: true
    }
  );

  return response.data.application;
};

export const updateApplication = async (
  id,
  updates
) => {
  const response = await api.patch(
    `/applications/${id}`,
    updates
  );

  return response.data.application;
};

export const deleteApplication = async (
  id
) => {
  const response = await api.delete(
    `/applications/${id}`
  );

  return response.data;
};
