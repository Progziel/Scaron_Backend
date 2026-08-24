import { User } from "@prisma/client";
import {
  asyncHandler,
  NextFunction,
  Request,
  Response,
  sendResponse,
  HttpError,
  plantValidation,
  PlantInterface,
  updatePlantValidation,
} from "../../imports";

import PlantServices from "./plant.services";

class PlantController {
  public static createPlant = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      let user = req.user;
      const { error, value } = plantValidation.validate({
        ...req.body,
      });

      if (error) {
        return next(HttpError.validationError(error.details[0].message));
      }

      const plant = await PlantServices.createPlant(
        value as PlantInterface,
        user as User,
      );

      if (plant) {
        return sendResponse(
          res,
          201,
          "Plant created successfully",
          plant,
          "success",
        );
      }
    },
  );

  public static getAllPlants = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      // const user = req.user;
      const {
        status = "",
        page = 1,
        pageSize = 10,
        userId,
        search = "",
        startCapacity = 0,
        endCapacity = 0,
        latitude = 0,
        longitude = 0,
      } = req.query;

      const plants = await PlantServices.getAllPlants(
        userId as string,
        status as string,
        Number(page),
        Number(pageSize),
        search as string,
        Number(startCapacity),
        Number(endCapacity),
        Number(latitude),
        Number(longitude),
      );

      if (plants) {
        return sendResponse(
          res,
          200,
          "Plants fetched successfully",
          plants,
          "success",
        );
      }
    },
  );

  public static getPlantById = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const { id } = req.query;
      if (!id) return next(HttpError.badRequest("Plant ID is required"));

      const plant = await PlantServices.getPlantByIdService(id as string);

      if (plant) {
        return sendResponse(
          res,
          200,
          "Plant fetched successfully",
          plant,
          "success",
        );
      }
    },
  );

  // Get Device List of Plant
  public static getDeviceListOfPlant = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const { AutoID, type = "INVERTER", email } = req.query;

      if (!AutoID || !email)
        return next(HttpError.badRequest("Plant ID or Email is required"));
      const device = await PlantServices.getDeviceListOfPlantService(
        AutoID as string,
        type as string,
        email as string,
      );
      if (device) {
        return sendResponse(
          res,
          200,
          "Device List fetched successfully",
          device,
          "success",
        );
      }
    },
  );

  // Update Plant Details
  public static updatePlant = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      let user = req.user;
      const { error, value } = updatePlantValidation.validate({
        ...req.body,
      });

      if (error) {
        return next(HttpError.validationError(error.details[0].message));
      }

      const plant = await PlantServices.updatePlantService(value, user as User);

      if (plant) {
        return sendResponse(
          res,
          200,
          "Plant updated successfully",
          plant,
          "success",
        );
      }
    },
  );

  // Get Plant Flow Diagram data
  public static getPlantFlowDiagram = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const { plantId } = req.query;
      if (!plantId) return next(HttpError.badRequest("Plant ID is required"));
      const device: any = await PlantServices.getPlantFlowDiagramService(
        plantId as string,
      );
      if (device) {
        return sendResponse(
          res,
          200,
          "Device List fetched successfully",
          device,
          "success",
        );
      }
    },
  );
  // Delete Plant
  public static deletePlant = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      let user = req.user;
      const { AutoId, CustomerEmail } = req.query;
      if (!AutoId) return next(HttpError.badRequest("Auto ID is required"));
      const plant = await PlantServices.deletePlantService(
        AutoId as string,
        CustomerEmail as string,
        user as User,
      );
      if (plant) {
        return sendResponse(
          res,
          200,
          "Plant deleted successfully",
          plant,
          "success",
        );
      }
    },
  );

  // Get Analytics Count (uses optimized plant analytics summary)
  public static getAnalyticsCount = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const userId = req.user.id;

      const analytics = await PlantServices.getAnalyticsCountService(
        userId as string,
      );
      
      if (analytics) {
        return sendResponse(
          res,
          200,
          "Analytics Count fetched successfully",
          analytics,
          "success",
        );
      }

      return [];
    },
  );

  // Get Plant Analytics Summary (NEW - Optimized)
  public static getPlantAnalyticsSummary = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const { userId } = req.query;
      const userIdToUse = userId || req.user.id;

      const analytics = await PlantServices.getPlantAnalyticsSummaryService(
        userIdToUse as string,
      );

      if (analytics) {
        return sendResponse(
          res,
          200,
          "Plant Analytics Summary fetched successfully",
          analytics,
          "success",
        );
      }

      return sendResponse(
        res,
        200,
        "No analytics data found",
        {
          currentPower: 0,
          todayGeneration: 0,
          totalGeneration: 0,
          totalKwp: 0,
        },
        "success",
      );
    },
  );

  static plantOverView = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const userId = req.user.id;
      const { plantId } = req.query;
      if (!plantId) return next(HttpError.badRequest("Plant ID is required"));

      const plantCount = await PlantServices.plantCountByIdService(
        plantId as string,
      );

      if (plantCount) {
        return sendResponse(
          res,
          200,
          "Plant Count fetched successfully",
          plantCount,
          "success",
        );
      }
    },
  );
}
export default PlantController;
