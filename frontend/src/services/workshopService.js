import api from "./api";

const base = "/workshop";

export function workshopError(error, fallback) {
  return error?.response?.data?.error || fallback;
}

export async function getWorkshopStatus() {
  const { data } = await api.get(`${base}/catalog/status`);
  return data;
}

export async function listWorkshopProducts(params) {
  const { data } = await api.get(`${base}/products`, { params });
  return data;
}

export async function getWorkshopProduct(id) {
  const { data } = await api.get(`${base}/products/${id}`);
  return data;
}

export async function createWorkshopProduct(body) {
  const { data } = await api.post(`${base}/products`, body);
  return data;
}

export async function updateWorkshopProduct(id, body) {
  const { data } = await api.put(`${base}/products/${id}`, body);
  return data;
}

export async function deleteWorkshopProduct(id) {
  const { data } = await api.delete(`${base}/products/${id}`);
  return data;
}

export async function duplicateWorkshopProduct(id) {
  const { data } = await api.post(`${base}/products/${id}/duplicate`);
  return data;
}

export async function compareWorkshopProducts(ids) {
  const { data } = await api.get(`${base}/compare`, { params: { ids: ids.join(",") } });
  return data;
}

export async function refreshWorkshopCosts(id) {
  const { data } = await api.post(`${base}/products/${id}/refresh-costs`);
  return data;
}

export async function searchWorkshopItems(search) {
  const { data } = await api.get(`${base}/catalog/items`, { params: { search } });
  return data;
}

export async function searchWorkshopBaseProducts(search) {
  const { data } = await api.get(`${base}/catalog/base-products`, { params: { search } });
  return data;
}

export async function getWorkshopComposition(everestItemId) {
  const { data } = await api.get(`${base}/catalog/base-products/${everestItemId}/composition`);
  return data;
}
