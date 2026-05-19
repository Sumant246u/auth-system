import jwt from "jsonwebtoken";

export const authMiddleware = async (req, res, next) => {
    try {
        const token = req.cookies.accessToken;

        if (!token) {
            return res.status(401).json({
                message: "Unauthorized"
            })
        }

        const decode = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
        req.user = decode;
        next();
    } catch (error) {
        return res.status(401).json({
            message: "Invalid token"
        })
    }
};