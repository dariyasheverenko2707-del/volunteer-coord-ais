import { ITaskRepository, IUserRepository, TaskFilterQuery } from "../repositories/PgTaskRepository";

export interface IFileStorage {
  upload(bucket: string, key: string, buffer: Buffer): Promise<string>;
}

export interface CreateTaskDTO {
  title: string;
  description: string;
  categoryId: number;
  districtId: number;
}

export interface TaskDTO {
  taskId: number;
  title: string;
  categoryId: number;
  districtId: number;
  status: string;
  authorId: number;
}

export class ForbiddenError extends Error {}
export class ConflictError extends Error {}

export interface ITaskService {
  listFiltered(query: TaskFilterQuery): Promise<TaskDTO[]>;
  createTask(dto: CreateTaskDTO, authorId: number): Promise<TaskDTO>;
  claimTask(taskId: number, volunteerId: number): Promise<{ taskId: number; volunteerId: number; status: string }>;
}

// Принцип SRP и шаблон DI: зависимости передаются через конструктор
export class TaskServiceImpl implements ITaskService {
  constructor(
    private readonly taskRepository: ITaskRepository,
    private readonly userRepository: IUserRepository,
    private readonly fileStorage: IFileStorage
  ) {}

  async listFiltered(query: TaskFilterQuery): Promise<TaskDTO[]> {
    const items = await this.taskRepository.findFiltered(query);
    return items.map(item => ({
      taskId: item.id,
      title: item.title,
      categoryId: item.categoryId,
      districtId: item.districtId,
      status: item.status,
      authorId: item.authorId
    }));
  }

  async createTask(dto: CreateTaskDTO, authorId: number): Promise<TaskDTO> {
    const author = await this.userRepository.findById(authorId);
    if (!author || !author.isVerified) {
      throw new ForbiddenError("Только верифицированный пользователь может создавать заявки");
    }
    const saved = await this.taskRepository.create({
      ...dto,
      authorId,
      status: "open"
    });
    return {
      taskId: saved.id,
      title: saved.title,
      categoryId: saved.categoryId,
      districtId: saved.districtId,
      status: saved.status,
      authorId: saved.authorId
    };
  }

  async claimTask(taskId: number, volunteerId: number) {
    const updated = await this.taskRepository.claimAtomic(taskId, volunteerId);
    if (updated === 0) {
      throw new ConflictError("Заявка уже принята другим волонтером или недоступна");
    }
    return { taskId, volunteerId, status: "in_progress" };
  }
}
