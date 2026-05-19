import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../model/User.js";
import Session from "../model/Session.js";
import { generateAccessToken, generateRefreshToken } from "../utils/generateToken.js";

const isProduction = process.env.NODE_ENV === "production";

const cookieOptions = (maxAge) => ({
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    ...(maxAge !== undefined && { maxAge }),
});

export const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(400).json({
                message: "User already exists",
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.create({
            name,
            email,
            password: hashedPassword,
        });

        return res.status(201).json({
            message: "Registration successful",
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message,
        });
    }
};

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                message: "Invalid credentials",
            });
        }

        if (user.lockUntil && user.lockUntil > Date.now()) {
            return res.status(423).json({
                message: "Account temporarily locked",
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            user.failedLoginAttempts += 1;

            if (user.failedLoginAttempts >= 5) {
                user.lockUntil = Date.now() + 15 * 60 * 1000;
            }
            await user.save();

            return res.status(400).json({
                message: "Invalid credentials",
            });
        }

        user.failedLoginAttempts = 0;
        user.lockUntil = null;

        await user.save();

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        await Session.create({
            userId: user._id,
            refreshToken,
            device: req.headers["user-agent"],
            ipAddress: req.ip,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });

        res.cookie("accessToken", accessToken, cookieOptions(15 * 60 * 1000));
        res.cookie("refreshToken", refreshToken, cookieOptions(7 * 24 * 60 * 60 * 1000));

        return res.status(200).json({
            message: "Login successful",
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message,
        });
    }
};

export const refreshAccessToken = async (req, res) => {
    try {
        const refreshToken = req.cookies.refreshToken;
        if (!refreshToken) {
            return res.status(401).json({
                message: "Unauthorized",
            });
        }

        const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

        const session = await Session.findOne({ refreshToken });

        if (!session) {
            return res.status(401).json({
                message: "Invalid Session",
            });
        }

        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                message: "Invalid Session",
            });
        }

        const newAccessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);

        session.refreshToken = newRefreshToken;
        await session.save();

        res.cookie("accessToken", newAccessToken, cookieOptions(15 * 60 * 1000));
        res.cookie("refreshToken", newRefreshToken, cookieOptions(7 * 24 * 60 * 60 * 1000));

        return res.status(200).json({
            message: "Token refreshed",
        });
    } catch (error) {
        return res.status(401).json({
            message: "Invalid token",
        });
    }
};

export const logout = async (req, res) => {
    try {
        const refreshToken = req.cookies.refreshToken;

        if (refreshToken) {
            await Session.findOneAndDelete({ refreshToken });
        }

        res.clearCookie("accessToken", cookieOptions());
        res.clearCookie("refreshToken", cookieOptions());

        return res.status(200).json({
            message: "Logout successful",
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message,
        });
    }
};

export const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        const resetToken = crypto.randomBytes(32).toString("hex");

        user.resetPasswordToken = resetToken;
        user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

        await user.save();

        return res.json({
            message: "Reset link generated",
            resetToken,
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message,
        });
    }
};

export const resetPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const { password } = req.body;

        const user = await User.findOne({
            resetPasswordToken: token,
            resetPasswordExpires: {
                $gt: Date.now(),
            },
        });

        if (!user) {
            return res.status(400).json({
                message: "Invalid or expired token",
            });
        }

        user.password = await bcrypt.hash(password, 10);
        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;

        await user.save();

        return res.json({
            message: "Password reset successful",
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message,
        });
    }
};
