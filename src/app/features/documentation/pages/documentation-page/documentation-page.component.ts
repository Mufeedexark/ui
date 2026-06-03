import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { finalize } from 'rxjs';

import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { DocumentationApiService } from '../../data-access/documentation-api.service';
import { DocumentationContent, DocumentationDocument } from '../../data-access/documentation.models';

@Component({
  selector: 'app-documentation-page',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatProgressBarModule, PageHeaderComponent],
  templateUrl: './documentation-page.component.html',
  styleUrl: './documentation-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DocumentationPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly documentationApi = inject(DocumentationApiService);

  protected readonly documents = signal<DocumentationDocument[]>([]);
  protected readonly selectedDocument = signal<DocumentationContent | null>(null);
  protected readonly selectedSlug = signal('');
  protected readonly isLoadingList = signal(false);
  protected readonly isLoadingDocument = signal(false);
  protected readonly isDownloading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly groupedDocuments = computed(() => {
    const groups = new Map<string, DocumentationDocument[]>();
    this.documents().forEach((document) => {
      const documents = groups.get(document.category) ?? [];
      documents.push(document);
      groups.set(document.category, documents);
    });

    return Array.from(groups.entries()).map(([category, documents]) => ({
      category,
      documents: documents.sort((left, right) => left.displayOrder - right.displayOrder)
    }));
  });

  protected readonly renderedContent = computed(() => this.renderMarkdown(this.selectedDocument()?.content ?? ''));

  constructor() {
    this.loadDocuments();
  }

  protected selectDocument(document: DocumentationDocument) {
    if (document.slug === this.selectedSlug() && this.selectedDocument()) {
      return;
    }

    this.selectedSlug.set(document.slug);
    this.isLoadingDocument.set(true);
    this.errorMessage.set('');

    this.documentationApi
      .getDocument(document.slug)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingDocument.set(false))
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load documentation.');
          }

          this.selectedDocument.set(response.data);
        },
        error: (error: unknown) => {
          this.errorMessage.set(readApiErrorMessage(error, 'Unable to load documentation.'));
        }
      });
  }

  protected downloadDocument(document = this.selectedDocument()) {
    if (!document) {
      return;
    }

    this.isDownloading.set(true);
    this.errorMessage.set('');

    this.documentationApi
      .downloadDocument(document.slug)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isDownloading.set(false))
      )
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const anchor = window.document.createElement('a');
          anchor.href = url;
          anchor.download = document.fileName;
          anchor.click();
          URL.revokeObjectURL(url);
        },
        error: (error: unknown) => {
          this.errorMessage.set(readApiErrorMessage(error, 'Unable to download documentation.'));
        }
      });
  }

  protected formatDate(value: string) {
    return value ? new Date(value).toLocaleString() : '';
  }

  private loadDocuments() {
    this.isLoadingList.set(true);
    this.errorMessage.set('');

    this.documentationApi
      .getDocuments()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingList.set(false))
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load documentation.');
          }

          const documents = response.data.sort((left, right) => left.displayOrder - right.displayOrder);
          this.documents.set(documents);

          if (documents.length > 0) {
            this.selectDocument(documents[0]);
          }
        },
        error: (error: unknown) => {
          this.errorMessage.set(readApiErrorMessage(error, 'Unable to load documentation.'));
        }
      });
  }

  private renderMarkdown(markdown: string) {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const html: string[] = [];
    let listType: 'ul' | 'ol' | null = null;
    let inCodeBlock = false;
    let codeLanguage = '';
    let codeLines: string[] = [];

    const closeList = () => {
      if (listType) {
        html.push(`</${listType}>`);
        listType = null;
      }
    };

    const closeCodeBlock = () => {
      if (!inCodeBlock) {
        return;
      }

      const languageClass = codeLanguage ? ` documentation-viewer__code--${this.escapeAttribute(codeLanguage)}` : '';
      html.push(`<pre class="documentation-viewer__code${languageClass}"><code>${this.escapeHtml(codeLines.join('\n'))}</code></pre>`);
      inCodeBlock = false;
      codeLanguage = '';
      codeLines = [];
    };

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? '';
      const trimmed = line.trim();

      if (trimmed.startsWith('```')) {
        if (inCodeBlock) {
          closeCodeBlock();
        } else {
          closeList();
          inCodeBlock = true;
          codeLanguage = trimmed.replace(/^```/, '').trim().toLowerCase();
          codeLines = [];
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(line);
        continue;
      }

      if (!trimmed) {
        closeList();
        continue;
      }

      if (trimmed.startsWith('|') && lines[index + 1]?.trim().startsWith('|')) {
        closeList();
        const tableLines = [trimmed];
        index += 1;

        while (lines[index]?.trim().startsWith('|')) {
          tableLines.push(lines[index].trim());
          index += 1;
        }

        index -= 1;
        html.push(this.renderTable(tableLines));
        continue;
      }

      const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
      if (headingMatch) {
        closeList();
        const level = headingMatch[1].length;
        html.push(`<h${level}>${this.renderInline(headingMatch[2])}</h${level}>`);
        continue;
      }

      const unorderedMatch = /^[-*]\s+(.+)$/.exec(trimmed);
      if (unorderedMatch) {
        if (listType !== 'ul') {
          closeList();
          html.push('<ul>');
          listType = 'ul';
        }

        html.push(`<li>${this.renderInline(unorderedMatch[1])}</li>`);
        continue;
      }

      const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
      if (orderedMatch) {
        if (listType !== 'ol') {
          closeList();
          html.push('<ol>');
          listType = 'ol';
        }

        html.push(`<li>${this.renderInline(orderedMatch[1])}</li>`);
        continue;
      }

      closeList();
      html.push(`<p>${this.renderInline(trimmed)}</p>`);
    }

    closeCodeBlock();
    closeList();

    return html.join('');
  }

  private renderTable(lines: string[]) {
    const rows = lines
      .filter((line, index) => index !== 1 || !/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line))
      .map((line) => line.split('|').slice(1, -1).map((cell) => this.renderInline(cell.trim())));

    if (rows.length === 0) {
      return '';
    }

    const [header, ...bodyRows] = rows;
    return [
      '<div class="documentation-viewer__table-wrap"><table>',
      `<thead><tr>${header.map((cell) => `<th>${cell}</th>`).join('')}</tr></thead>`,
      `<tbody>${bodyRows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>`,
      '</table></div>'
    ].join('');
  }

  private renderInline(value: string) {
    return this.escapeHtml(value)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.+?)`/g, '<code>$1</code>');
  }

  private escapeHtml(value: string) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private escapeAttribute(value: string) {
    return value.replace(/[^a-z0-9_-]/gi, '');
  }
}
