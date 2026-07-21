interface BTreeNode<T> {
  keys: number[];
  values: T[][];
  children: BTreeNode<T>[];
  leaf: boolean;
}

export class BTreeIndex<T> {
  private root: BTreeNode<T>;
  private degree: number;
  private extractKey: (value: T) => number;

  constructor(opts: { degree?: number; extractKey: (value: T) => number }) {
    this.degree = opts.degree ?? 64;
    this.extractKey = opts.extractKey;
    this.root = { keys: [], values: [], children: [], leaf: true };
  }

  insert(value: T): void {
    const key = this.extractKey(value);
    const root = this.root;
    if (root.keys.length === 2 * this.degree - 1) {
      const newRoot: BTreeNode<T> = { keys: [], values: [], children: [root], leaf: false };
      this.splitChild(newRoot, 0);
      this.root = newRoot;
    }
    this.insertNonFull(this.root, key, value);
  }

  search(key: number): T[] {
    const results: T[] = [];
    let node = this.root;
    while (true) {
      let i = 0;
      while (i < node.keys.length && key > node.keys[i]!) i++;
      if (i < node.keys.length && key === node.keys[i]) {
        results.push(...node.values[i]!);
        let j = i + 1;
        while (j < node.keys.length && node.keys[j] === key) {
          results.push(...node.values[j]!);
          j++;
        }
        return results;
      }
      if (node.leaf) return results;
      node = node.children[i]!;
    }
  }

  range(min: number, max: number): T[] {
    const results: T[] = [];
    this.inOrderTraversal(this.root, (node, i) => {
      if (node.keys[i]! >= min && node.keys[i]! <= max) {
        results.push(...node.values[i]!);
      }
    });
    return results;
  }

  size(): number {
    let count = 0;
    this.inOrderTraversal(this.root, () => { count++; });
    return count;
  }

  private insertNonFull(node: BTreeNode<T>, key: number, value: T): void {
    let i = node.keys.length - 1;
    if (node.leaf) {
      node.keys.push(0);
      node.values.push([]);
      while (i >= 0 && key < node.keys[i]!) {
        node.keys[i + 1] = node.keys[i]!;
        node.values[i + 1] = node.values[i]!;
        i--;
      }
      node.keys[i + 1] = key;
      node.values[i + 1] = [value];
    } else {
      while (i >= 0 && key < node.keys[i]!) i--;
      i++;
      if (node.children[i]!.keys.length === 2 * this.degree - 1) {
        this.splitChild(node, i);
        if (key > node.keys[i]!) i++;
      }
      this.insertNonFull(node.children[i]!, key, value);
    }
  }

  private splitChild(parent: BTreeNode<T>, index: number): void {
    const child = parent.children[index]!;
    const newNode: BTreeNode<T> = {
      keys: child.keys.splice(this.degree),
      values: child.values.splice(this.degree),
      children: child.leaf ? [] : child.children.splice(this.degree),
      leaf: child.leaf,
    };
    parent.keys.splice(index, 0, child.keys.pop()!);
    parent.values.splice(index, 0, child.values.pop()!);
    parent.children.splice(index + 1, 0, newNode);
  }

  private inOrderTraversal(node: BTreeNode<T>, visit: (node: BTreeNode<T>, i: number) => void): void {
    if (node.leaf) {
      for (let i = 0; i < node.keys.length; i++) visit(node, i);
    } else {
      for (let i = 0; i < node.keys.length; i++) {
        this.inOrderTraversal(node.children[i]!, visit);
        visit(node, i);
      }
      this.inOrderTraversal(node.children[node.keys.length]!, visit);
    }
  }
}
