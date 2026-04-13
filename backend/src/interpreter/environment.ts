import type { GoType } from '../ast/nodes';

export interface GoValue {
  value: unknown;
  dataType: GoType;
}

export class Environment {
  private store = new Map<string, GoValue>();

  constructor(
    private parent: Environment | null = null,
    public readonly scopeName: string = 'Global'
  ) {}

  get(name: string): GoValue | undefined {
    return this.store.get(name) ?? this.parent?.get(name);
  }

  /** Only looks in THIS scope (for duplicate-in-same-scope checks) */
  getOwn(name: string): GoValue | undefined {
    return this.store.get(name);
  }

  set(name: string, val: GoValue): void {
    if (this.store.has(name)) {
      this.store.set(name, val);
    } else if (this.parent?.hasAnywhere(name)) {
      this.parent.set(name, val);
    } else {
      this.store.set(name, val);
    }
  }

  define(name: string, val: GoValue): void {
    this.store.set(name, val);
  }

  hasAnywhere(name: string): boolean {
    return this.store.has(name) || (this.parent?.hasAnywhere(name) ?? false);
  }

  child(scopeName: string): Environment {
    return new Environment(this, scopeName);
  }
}
