import { createRoot, type Root } from "react-dom/client";

const storageListeners = new Set<(event: StorageEvent) => void>();

class HostNode {
  readonly nodeType = 1;
  readonly nodeName: string;
  readonly tagName: string;
  readonly namespaceURI = "http://www.w3.org/1999/xhtml";
  readonly style = {};
  readonly childNodes: HostNode[] = [];
  parentNode: HostNode | null = null;
  private text = "";

  constructor(readonly ownerDocument: HostDocument, tag: string) {
    this.nodeName = tag.toUpperCase();
    this.tagName = this.nodeName;
  }

  get firstChild(): HostNode | null {
    return this.childNodes[0] ?? null;
  }

  get textContent(): string {
    return this.text + this.childNodes.map((child) => child.textContent).join("");
  }

  set textContent(value: string) {
    this.text = value;
    this.childNodes.splice(0);
  }

  appendChild(child: HostNode): HostNode {
    if (child.parentNode) child.parentNode.removeChild(child);
    this.childNodes.push(child);
    child.parentNode = this;
    return child;
  }

  removeChild(child: HostNode): HostNode {
    const index = this.childNodes.indexOf(child);
    if (index >= 0) this.childNodes.splice(index, 1);
    child.parentNode = null;
    return child;
  }

  insertBefore(child: HostNode, before: HostNode): HostNode {
    if (child.parentNode) child.parentNode.removeChild(child);
    this.childNodes.splice(this.childNodes.indexOf(before), 0, child);
    child.parentNode = this;
    return child;
  }

  addEventListener(): void {}
  removeEventListener(): void {}
  setAttribute(): void {}
  removeAttribute(): void {}
}

class HostDocument {
  readonly nodeType = 9;
  readonly documentElement = new HostNode(this, "html");
  readonly activeElement = null;
  readonly visibilityState = "visible";
  cookie = "";
  defaultView: object | null = null;

  createElement(tag: string): HostNode {
    return new HostNode(this, tag);
  }

  addEventListener(): void {}
  removeEventListener(): void {}
}

export function installMountedReactHost(): { container: HostNode; root: Root; dispatchStorage: (event: Pick<StorageEvent, "key" | "oldValue" | "newValue">) => void; cleanup: () => void } {
  const document = new HostDocument();
  const window = {
    document,
    HTMLElement: HostNode,
    HTMLIFrameElement: class {},
    location: { href: "http://localhost/riwayat", origin: "http://localhost", hash: "" },
    addEventListener: (type: string, listener: (event: StorageEvent) => void) => {
      if (type === "storage") storageListeners.add(listener);
    },
    removeEventListener: (type: string, listener: (event: StorageEvent) => void) => {
      if (type === "storage") storageListeners.delete(listener);
    },
  };
  document.defaultView = window;
  for (const [key, value] of Object.entries({ window, document, IS_REACT_ACT_ENVIRONMENT: true })) {
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  const container = document.createElement("div");
  const root = createRoot(container as unknown as HTMLElement);
  return {
    container,
    root,
    dispatchStorage: (event) => storageListeners.forEach((listener) => listener(event as StorageEvent)),
    cleanup: () => {
      for (const key of ["window", "document", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, key);
    },
  };
}
