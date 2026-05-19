import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    action: String,
    ipAddress: String,
    device: String

}, { timestamps: true });

export default mongoose.model("AuditLog", auditLogSchema);