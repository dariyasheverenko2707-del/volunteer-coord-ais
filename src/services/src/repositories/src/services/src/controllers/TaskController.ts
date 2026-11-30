import { Request, Response } from "express";
import { ITaskService } from "../services/TaskServiceImpl";

// Принцип KISS: лаконичный контроллер без перегруженной логики
export class TaskController {
  constructor(private readonly taskService: ITaskService) {}

  getTasks = async (req: Request, res: Response): Promise<void> => {
    const tasks = await this.taskService.listFiltered({
      categoryId: req.query.categoryId ? Number(req.query.categoryId) : undefined,
      districtId: req.query.districtId ? Number(req.query.districtId) : undefined,
      status: typeof req.query.status === "string" ? req.query.status : "open"
    });
    res.status(200).json({ data: tasks });
  };
}
