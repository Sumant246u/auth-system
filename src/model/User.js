import mongoose from "mongoose";


const userSchema = new mongoose.Schema({

    name:{
        type:String,
        required:true
    },
    email:{
        type:String,
        required:true,
        unique:true
    },
    password:{
        type:String,
        required:true
    },
    role:{
        type:String,
        enum:["user", "admin"],
        default:"user"
    },
    isVerified:{
        type:Boolean,
        default:false
    },
    failedLoginAttempts:{
        type:Number,
        default:0
    },
    lockUntil: Date,
    mfaEnabled:{
        type: Boolean,
        default:false
    },
    
    mfaSecret:String,
    resetPasswordToken: String,
    resetPasswordExpires: Date

},{timestamps:true})

export default mongoose.model("User", userSchema);