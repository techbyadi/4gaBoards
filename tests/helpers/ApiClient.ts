import { APIRequestContext } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://localhost:3000';

// ---------------------------------------------------------------------------
// Domain types
// ---------------------------------------------------------------------------

export interface Project {
  id: string;
  name: string;
  position: number;
}

export interface Board {
  id: string;
  projectId: string;
  name: string;
  position: number;
}

export interface List {
  id: string;
  boardId: string;
  name: string;
  position: number;
}

export interface Card {
  id: string;
  listId: string;
  boardId: string;
  name: string;
  description: string | null;
  position: number;
}

export interface Task {
  id: string;
  cardId: string;
  name: string;
  isCompleted: boolean;
}

export interface Comment {
  id: string;
  cardId: string;
  data: { text: string; userId: string; userName: string };
  createdAt: string;
}

export interface Action {
  id: string;
  type: string;
  cardId: string | null;
  taskId: string | null;
  commentId: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// ApiClient
// ---------------------------------------------------------------------------

export class ApiClient {
  token = '';

  constructor(private readonly request: APIRequestContext) {}

  // --------------------------------------------------------------------------
  // Auth
  // --------------------------------------------------------------------------

  async login(emailOrUsername: string, password: string): Promise<void> {
    const res = await this.request.post(`${API_URL}/api/access-tokens`, {
      data: { emailOrUsername, password },
    });
    if (!res.ok()) throw new Error(`login failed: HTTP ${res.status()}`);
    const body = await res.json();
    this.token = body.item;
  }

  // --------------------------------------------------------------------------
  // Internal helpers
  // --------------------------------------------------------------------------

  private get authHeaders(): Record<string, string> {
    return { Authorization: `Bearer ${this.token}` };
  }

  private async post<T>(url: string, data: unknown): Promise<T> {
    const res = await this.request.post(`${API_URL}${url}`, {
      headers: this.authHeaders,
      data,
    });
    if (!res.ok()) throw new Error(`POST ${url} failed: HTTP ${res.status()}`);
    return res.json();
  }

  private async get<T>(url: string): Promise<T> {
    const res = await this.request.get(`${API_URL}${url}`, {
      headers: this.authHeaders,
    });
    if (!res.ok()) throw new Error(`GET ${url} failed: HTTP ${res.status()}`);
    return res.json();
  }

  private async patch<T>(url: string, data: unknown): Promise<T> {
    const res = await this.request.patch(`${API_URL}${url}`, {
      headers: this.authHeaders,
      data,
    });
    if (!res.ok()) throw new Error(`PATCH ${url} failed: HTTP ${res.status()}`);
    return res.json();
  }

  private async del<T>(url: string): Promise<T> {
    const res = await this.request.delete(`${API_URL}${url}`, {
      headers: this.authHeaders,
    });
    if (!res.ok()) throw new Error(`DELETE ${url} failed: HTTP ${res.status()}`);
    return res.json();
  }

  // --------------------------------------------------------------------------
  // Projects
  // --------------------------------------------------------------------------

  async createProject(name: string): Promise<Project> {
    const body = await this.post<{ item: Project }>('/api/projects', { name });
    return body.item;
  }

  async deleteProject(projectId: string): Promise<void> {
    await this.del<{ item: unknown }>(`/api/projects/${projectId}`);
  }

  async getProjects(): Promise<Project[]> {
    const body = await this.get<{ items: Project[] }>('/api/projects');
    return body.items;
  }

  // --------------------------------------------------------------------------
  // Boards
  // --------------------------------------------------------------------------

  async createBoard(projectId: string, name: string): Promise<Board> {
    const body = await this.post<{ item: Board }>(`/api/projects/${projectId}/boards`, {
      name,
      position: 1,
      isGithubConnected: false,
    });
    return body.item;
  }

  async exportBoard(boardId: string): Promise<string> {
    const body = await this.get<{ item: string }>(`/api/boards/${boardId}/export`);
    return body.item;
  }

  // Export file download uses cookie auth (not Bearer) — the /exports/* hook
  // reads `req.cookies.accessToken`, not the Authorization header.
  async downloadExport(url: string): Promise<number> {
    const res = await this.request.get(url, {
      headers: { Cookie: `accessToken=${this.token}` },
    });
    return res.status();
  }

  // --------------------------------------------------------------------------
  // Lists
  // --------------------------------------------------------------------------

  async createList(boardId: string, name: string): Promise<List> {
    const body = await this.post<{ item: List }>(`/api/boards/${boardId}/lists`, {
      name,
      position: 1,
      isCollapsed: false,
    });
    return body.item;
  }

  async getLists(boardId: string): Promise<List[]> {
    const body = await this.get<{ item: Board; included: { lists: List[] } }>(`/api/boards/${boardId}`);
    return body.included.lists;
  }

  // --------------------------------------------------------------------------
  // Cards
  // --------------------------------------------------------------------------

  async createCard(listId: string, name: string): Promise<Card> {
    const body = await this.post<{ item: Card }>(`/api/lists/${listId}/cards`, {
      name,
      position: 1,
    });
    return body.item;
  }

  async getCard(cardId: string): Promise<Card> {
    const body = await this.get<{ item: Card }>(`/api/cards/${cardId}`);
    return body.item;
  }

  async getCardByName(boardId: string, cardName: string): Promise<Card | undefined> {
    const body = await this.get<{ item: Board; included: { cards: Card[] } }>(`/api/boards/${boardId}`);
    return body.included.cards.find((c) => c.name === cardName);
  }

  async getCardStatus(cardId: string): Promise<number> {
    const res = await this.request.get(`${API_URL}/api/cards/${cardId}`, {
      headers: this.authHeaders,
    });
    return res.status();
  }

  async updateCard(cardId: string, fields: Partial<Pick<Card, 'name' | 'description'>>): Promise<Card> {
    const body = await this.patch<{ item: Card }>(`/api/cards/${cardId}`, fields);
    return body.item;
  }

  async deleteCard(cardId: string): Promise<Card> {
    const body = await this.del<{ item: Card }>(`/api/cards/${cardId}`);
    return body.item;
  }

  // --------------------------------------------------------------------------
  // Tasks
  // --------------------------------------------------------------------------

  async createTask(cardId: string, name: string): Promise<Task> {
    const body = await this.post<{ item: Task }>(`/api/cards/${cardId}/tasks`, {
      name,
      position: 1,
    });
    return body.item;
  }

  // --------------------------------------------------------------------------
  // Comments
  // --------------------------------------------------------------------------

  async createComment(cardId: string, text: string): Promise<Comment> {
    const body = await this.post<{ item: Comment }>(`/api/cards/${cardId}/comments`, { text });
    return body.item;
  }

  // --------------------------------------------------------------------------
  // Actions
  // --------------------------------------------------------------------------

  async getCardActions(cardId: string): Promise<Action[]> {
    const body = await this.get<{ items: Action[] }>(`/api/cards/${cardId}/actions`);
    return body.items;
  }
}
