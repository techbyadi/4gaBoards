import { ApiClient, Project, Board, List, Card } from './ApiClient';

export class DataFactory {
  constructor(private readonly client: ApiClient) {}

  async seedProject(name = 'Test'): Promise<Project> {
    return this.client.createProject(`${name} ${Date.now()}`);
  }

  async seedBoard(projectId: string, name = 'Test'): Promise<Board> {
    return this.client.createBoard(projectId, `${name} ${Date.now()}`);
  }

  async seedList(boardId: string, name = 'Test'): Promise<List> {
    return this.client.createList(boardId, `${name} ${Date.now()}`);
  }

  async seedCard(listId: string, name = 'Test'): Promise<Card> {
    return this.client.createCard(listId, `${name} ${Date.now()}`);
  }

  async cleanup(projectId: string): Promise<void> {
    await this.client.deleteProject(projectId);
  }
}
