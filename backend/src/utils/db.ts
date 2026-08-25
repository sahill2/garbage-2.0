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
