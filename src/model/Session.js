import mongoose  from "mongoose";

const sessionSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    refreshToken: String,
    device: String,
    ipAddress: String,

    expiresAt: Date
    
}, { timestamps: true });

export default mongoose.model("Session", sessionSchema);