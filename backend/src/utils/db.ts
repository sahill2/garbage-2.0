import mongoose from 'mongoose';

/**
 * Resolves an ID to query against MongoDB, supporting both direct string and ObjectId formats.
 * If the input is a valid 24-character hexadecimal ObjectId string, it returns an $in query
 * structure checking for both the string representation and the ObjectId representation.
 */
export const getQueryId = (id: string | any) => {
  if (!id) return id;
  const idStr = id.toString();
  if (mongoose.Types.ObjectId.isValid(idStr)) {
    return { $in: [idStr, new mongoose.Types.ObjectId(idStr)] };
  }
  return idStr;
};

/**
 * Resolves an array of IDs to query against MongoDB, supporting both direct string and ObjectId formats.
 * Returns a flat array of string and ObjectId values to be used directly in an $in query.
 */
export const getQueryIds = (ids: (string | any)[]) => {
  if (!ids || !Array.isArray(ids)) return [];
  const resolved: any[] = [];
  for (const id of ids) {
    if (!id) continue;
    const idStr = id.toString();
    resolved.push(idStr);
    if (mongoose.Types.ObjectId.isValid(idStr)) {
      resolved.push(new mongoose.Types.ObjectId(idStr));
    }
  }
  return resolved;
};
