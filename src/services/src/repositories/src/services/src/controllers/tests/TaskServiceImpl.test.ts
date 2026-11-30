import { TaskServiceImpl, ForbiddenError, ConflictError } from "../src/services/TaskServiceImpl";
import { PgTaskRepository, buildTaskFilterClause } from "../src/repositories/PgTaskRepository";

describe("TaskServiceImpl — модульные тесты функциональных требований", () => {
  const mockTaskRepo = {
    create: jest.fn(),
    findFiltered: jest.fn(),
    claimAtomic: jest.fn()
  };
  const mockUserRepo = { findById: jest.fn() };
  const mockStorage = { upload: jest.fn() };

  const service = new TaskServiceImpl(mockTaskRepo as any, mockUserRepo as any, mockStorage as any);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("FR-03: создает заявку для верифицированного пользователя", async () => {
    mockUserRepo.findById.mockResolvedValue({ id: 15, isVerified: true });
    mockTaskRepo.create.mockResolvedValue({
      id: 104,
      title: "Доставка продуктов",
      description: "Купить по списку",
      categoryId: 1,
      districtId: 2,
      status: "open",
      authorId: 15
    });

    const result = await service.createTask(
      { title: "Доставка продуктов", description: "Купить по списку", categoryId: 1, districtId: 2 },
      15
    );

    expect(result.taskId).toBe(104);
    expect(result.status).toBe("open");
    expect(mockTaskRepo.create).toHaveBeenCalledTimes(1);
  });

  test("FR-03: отклоняет создание заявки неверифицированным пользователем", async () => {
    mockUserRepo.findById.mockResolvedValue({ id: 19, isVerified: false });

    await expect(
      service.createTask({ title: "Помощь", description: "Описание", categoryId: 1, districtId: 1 }, 19)
    ).rejects.toThrow(ForbiddenError);
  });

  test("FR-04: корректно фильтрует открытые заявки", async () => {
    const repo = new PgTaskRepository();
    await repo.create({ title: "Помощь 1", description: "Desc", categoryId: 1, districtId: 2, status: "open", authorId: 15 });
    const found = await repo.findFiltered({ categoryId: 1, districtId: 2 });
    const clause = buildTaskFilterClause({ categoryId: 1, districtId: 2 });

    expect(found.length).toBe(1);
    expect(clause.params).toEqual(["open", 1, 2]);
  });

  test("FR-05: выбрасывает ConflictError, если заявка уже занята", async () => {
    mockTaskRepo.claimAtomic.mockResolvedValue(0);
    await expect(service.claimTask(104, 28)).rejects.toThrow(ConflictError);
  });
});
