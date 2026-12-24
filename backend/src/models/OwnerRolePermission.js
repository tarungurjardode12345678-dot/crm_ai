const mongoose = require('mongoose');

const ownerRolePermissionSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  role: { type: String, required: true, trim: true },
  modulePermissions: { type: mongoose.Schema.Types.Mixed, required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

ownerRolePermissionSchema.index({ tenantId: 1, role: 1 }, { unique: true });

module.exports = mongoose.model('OwnerRolePermission', ownerRolePermissionSchema);
