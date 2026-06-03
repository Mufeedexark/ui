export interface DocumentationDocument {
  slug: string;
  title: string;
  description: string;
  category: string;
  fileName: string;
  displayOrder: number;
}

export interface DocumentationContent extends DocumentationDocument {
  content: string;
  lastModifiedUtc: string;
}
