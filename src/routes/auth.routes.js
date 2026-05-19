import express from "express";
import { forgotPassword, login, logout, refreshAccessToken, register, resetPassword } from "../controllers/auth.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import  authorize from "../middleware/authorize.middleware.js";


const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refreshAccessToken);
router.post("/logout", logout);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);

router.get("/profile", authMiddleware, (req,res)=>{
    return res.json(req.user);
})

router.delete("/users/:id", authMiddleware,authorize("admin"), async(req,res)=>{
    return res.json({
        message: "User deleted"
    });
})

export default router;