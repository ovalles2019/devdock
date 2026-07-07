import * as vscode from "vscode";

// ---------- API client ----------

interface Service {
  id: string;
  name: string;
  owner: string;
  tier: string;
  health: string;
  docs: string;
  repo: string;
}

interface TemplateFile {
  path: string;
  content: string;
}

interface TemplateDetail {
  id: string;
  name: string;
  description: string;
  files: TemplateFile[];
}

function config() {
  const cfg = vscode.workspace.getConfiguration("devdock");
  return {
    baseUrl: cfg.get<string>("apiBaseUrl", "http://localhost:8000"),
    apiKey: cfg.get<string>("apiKey", "dev-local-key"),
  };
}

async function apiGet<T>(path: string): Promise<T> {
  const { baseUrl, apiKey } = config();
  const resp = await fetch(`${baseUrl}${path}`, {
    headers: { "X-API-Key": apiKey },
  });
  if (!resp.ok) {
    throw new Error(`DevDock API ${resp.status}: ${await resp.text()}`);
  }
  return (await resp.json()) as T;
}

// ---------- Service catalog TreeView ----------

class ServiceItem extends vscode.TreeItem {
  constructor(public readonly service: Service) {
    super(service.name, vscode.TreeItemCollapsibleState.None);
    const healthy = service.health === "healthy";
    this.description = `${service.owner} · ${service.tier}`;
    this.tooltip = `${service.name}\nOwner: ${service.owner}\nTier: ${service.tier}\nHealth: ${service.health}`;
    this.iconPath = new vscode.ThemeIcon(
      healthy ? "pass-filled" : "warning",
      new vscode.ThemeColor(healthy ? "testing.iconPassed" : "problemsWarningIcon.foreground")
    );
    this.command = {
      command: "devdock.openServiceDocs",
      title: "Open Docs",
      arguments: [service],
    };
  }
}

class ServiceCatalogProvider implements vscode.TreeDataProvider<ServiceItem> {
  private _onDidChange = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this._onDidChange.event;

  refresh(): void {
    this._onDidChange.fire();
  }

  getTreeItem(element: ServiceItem): vscode.TreeItem {
    return element;
  }

  async getChildren(): Promise<ServiceItem[]> {
    try {
      const data = await apiGet<{ services: Service[] }>("/api/v1/services");
      return data.services.map((s) => new ServiceItem(s));
    } catch (err) {
      vscode.window.showErrorMessage(`DevDock: could not load catalog — ${err}`);
      return [];
    }
  }
}

// ---------- Golden-path scaffolding ----------

async function scaffoldService(): Promise<void> {
  try {
    const list = await apiGet<{ templates: { id: string; name: string; description: string }[] }>(
      "/api/v1/templates"
    );

    const picked = await vscode.window.showQuickPick(
      list.templates.map((t) => ({ label: t.name, detail: t.description, id: t.id })),
      { placeHolder: "Pick a golden-path template" }
    );
    if (!picked) return;

    const serviceName = await vscode.window.showInputBox({
      prompt: "New service name (kebab-case)",
      placeHolder: "my-new-service",
      validateInput: (v) =>
        /^[a-z][a-z0-9-]*$/.test(v) ? undefined : "Use kebab-case: lowercase letters, digits, hyphens",
    });
    if (!serviceName) return;

    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
      vscode.window.showErrorMessage("Open a folder first — the service will be scaffolded inside it.");
      return;
    }

    const template = await apiGet<TemplateDetail>(`/api/v1/templates/${picked.id}`);
    const root = vscode.Uri.joinPath(folders[0].uri, serviceName);

    for (const file of template.files) {
      const target = vscode.Uri.joinPath(root, file.path);
      const content = file.content.replaceAll("{{SERVICE_NAME}}", serviceName);
      await vscode.workspace.fs.writeFile(target, Buffer.from(content, "utf8"));
    }

    const readme = vscode.Uri.joinPath(root, "README.md");
    await vscode.window.showTextDocument(readme);
    vscode.window.showInformationMessage(
      `DevDock: scaffolded '${serviceName}' from ${template.name} — CI and Dockerfile pre-wired.`
    );
  } catch (err) {
    vscode.window.showErrorMessage(`DevDock: scaffold failed — ${err}`);
  }
}

// ---------- Activation ----------

export function activate(context: vscode.ExtensionContext) {
  const provider = new ServiceCatalogProvider();
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider("devdockServices", provider),
    vscode.commands.registerCommand("devdock.refreshCatalog", () => provider.refresh()),
    vscode.commands.registerCommand("devdock.scaffoldService", scaffoldService),
    vscode.commands.registerCommand("devdock.openServiceDocs", (service: Service) => {
      if (service?.docs) {
        vscode.env.openExternal(vscode.Uri.parse(service.docs));
      }
    })
  );
}

export function deactivate() {}
