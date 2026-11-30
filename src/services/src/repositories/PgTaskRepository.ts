export interface TaskEntity {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  districtId: number;
  status: "open" | "in_progress" | "on_review" | "completed";
  authorId: number;
  volunteerId?: number;
}

export interface TaskFilterQuery {
  categoryId?: number;
  districtId?: number;
  status?: string;
}

export interface ITaskRepository {
  findFiltered(filter: TaskFilterQuery): Promise<TaskEntity[]>;
  create(data: Omit<TaskEntity, "id">): Promise<TaskEntity>;
  claimAtomic(taskId: number, volunteerId: number): Promise<number>;
}

export interface IUserRepository {
  findById(id: number): Promise<{ id: number; isVerified: boolean } | null>;
}

// Принцип DRY: единая вспомогательная функция сборки условий фильтрации
export function buildTaskFilterClause(filter: TaskFilterQuery): { sql: string; params: unknown[] } {
  const conditions: string[] = ["status = $1"];
  const params: unknown[] = [filter.status ?? "open"];

  if (filter.categoryId !== undefined) {
    params.push(filter.categoryId);
    conditions.push(`category_id = $${params.length}`);
  }
  if (filter.districtId !== undefined) {
    params.push(filter.districtId);
    conditions.push(`district_id = $${params.length}`);
  }
  return { sql: conditions.join(" AND "), params };
}

export class PgTaskRepository implements ITaskRepository {
  private tasks: TaskEntity[] = [];
  private nextId = 100;

  async findFiltered(filter: TaskFilterQuery): Promise<TaskEntity[]> {
    const status = filter.status ?? "open";
    return this.tasks.filter(
      t =>
        t.status === status &&
        (filter.categoryId === undefined || t.categoryId === filter.categoryId) &&
        (filter.districtId === undefined || t.districtId === filter.districtId)
    );
  }

  async create(data: Omit<TaskEntity, "id">): Promise<TaskEntity> {
    const entity: TaskEntity = { id: ++this.nextId, ...data };
    this.tasks.push(entity);
    return entity;
  }

  async claimAtomic(taskId: number, volunteerId: number): Promise<number> {
    const task = this.tasks.find(t => t.id === taskId && t.status === "open");
    if (!task) return 0;
    task.status = "in_progress";
    task.volunteerId = volunteerId;
    return 1;
  }
}
