import { Router } from "express";
import { checkToken } from "../../imports";
import AuthController from "./auth.controller";

const router = Router();

router.post("/login", AuthController.login);
router.post("/CreateAdmin", AuthController.register);
router.post("/register", checkToken, AuthController.register);
router.post("/forgot-password", AuthController.forgotPassword);
router.post("/verify-otp", AuthController.verifyOTP);
router.post("/reset-password", checkToken, AuthController.resetPassword);
router.post("/change-password", checkToken, AuthController.changePassword);
router.post("/refreshToken", AuthController.refreshToken);
router.post("/logout-all-devices", checkToken, AuthController.logoutAllDevices);
router.post("/logout-device", checkToken, AuthController.logoutSingleDevice);
router.get("/get-active-sessions", checkToken, AuthController.getActiveSessions);

// ======================== User Management ========================
router.get("/user_list", checkToken, AuthController.userList);
router.get("/getUserById", checkToken, AuthController.getUserById);
router.put("/update_user", checkToken, AuthController.updateUser);
router.get("/getAllUsers", checkToken, AuthController.getAllUsers);
router.get("/activityLog", checkToken, AuthController.getActivityLog);
router.get("/getDashboardCount", checkToken, AuthController.getDashboardCount);
router.delete("/deleteUserById", checkToken, AuthController.deleteUserById);
router.delete("/deleteUser", checkToken, AuthController.deleteUser);

export default router;
