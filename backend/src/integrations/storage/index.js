import * as cos from '../cos/client.js';
import * as local from './local.js';

export function getStorageProvider() {
  return process.env.STORAGE_PROVIDER === 'cos' ? 'cos' : 'local';
}

export async function putObject(params) {
  return getStorageProvider() === 'cos' ? cos.putObject(params) : local.putObject(params);
}

export function getObjectStream(params) {
  return getStorageProvider() === 'cos' ? cos.getObjectStream(params) : local.getObjectStream(params);
}

export async function headObject(params) {
  return getStorageProvider() === 'cos' ? cos.headObject(params) : local.headObject(params);
}

export async function deleteObject(params) {
  return getStorageProvider() === 'cos' ? cos.deleteObject(params) : local.deleteObject(params);
}

export async function listObjects(params) {
  return getStorageProvider() === 'cos' ? cos.listObjects(params) : local.listObjects(params);
}

export async function checkStorageHealth() {
  return getStorageProvider() === 'cos'
    ? cos.checkCosHealth()
    : local.checkLocalStorageHealth();
}
