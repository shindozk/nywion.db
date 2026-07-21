export interface AccessRule {
  table: string;
  operations: ('read' | 'write' | 'delete' | 'admin')[];
  roles?: string[];
}

export class AccessControl {
  private rules: AccessRule[] = [];

  addRule(rule: AccessRule): void {
    this.rules.push(rule);
  }

  removeRule(table: string): void {
    this.rules = this.rules.filter((r) => r.table !== table);
  }

  can(table: string, operation: 'read' | 'write' | 'delete' | 'admin', role?: string): boolean {
    const rule = this.rules.find((r) => r.table === table || r.table === '*');
    if (!rule) return true;
    if (!rule.operations.includes(operation)) return false;
    if (role && rule.roles && rule.roles.length > 0) {
      return rule.roles.includes(role);
    }
    return true;
  }

  listRules(): AccessRule[] {
    return [...this.rules];
  }
}
