import mongoose from 'mongoose';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_ENTITY_TYPES,
  DOCUMENT_VISIBILITIES,
} from '../constants/finance.constants.js';

const { Schema } = mongoose;

const documentSchema = new Schema(
  {
    documentNumber: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    format: { type: String, trim: true, lowercase: true, maxlength: 20 },
    mimeType: { type: String, required: true, trim: true, maxlength: 120 },
    size: { type: Number, required: true, min: 1, max: 10 * 1024 * 1024 },
    category: { type: String, enum: DOCUMENT_CATEGORIES, required: true, index: true },
    entityType: { type: String, enum: DOCUMENT_ENTITY_TYPES },
    entityId: { type: Schema.Types.ObjectId, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    visibility: {
      type: String,
      enum: Object.values(DOCUMENT_VISIBILITIES),
      default: DOCUMENT_VISIBILITIES.ENTITY,
      required: true,
      index: true,
    },
    cloudinary: {
      assetId: { type: String, required: true, select: false },
      publicId: { type: String, required: true, select: false },
      resourceType: { type: String, required: true, select: false },
      deliveryType: { type: String, required: true, default: 'authenticated', select: false },
      version: { type: Number, select: false },
    },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
    archivedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, optimisticConcurrency: true },
);

documentSchema.index({ entityType: 1, entityId: 1, archivedAt: 1 });
documentSchema.index({ visibility: 1, department: 1, owner: 1, createdAt: -1 });

export const Document = mongoose.model('Document', documentSchema);
