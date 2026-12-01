import { ValidationError } from '@/domain/errors';
import type { RedactionFinding, RedactionKind, RedactionResult } from '@/domain/models';

interface RedactionRule {
  readonly kind: RedactionKind;
  readonly placeholder: string;
  readonly pattern: RegExp;
}

const PROMPT_INJECTION_PATTERNS: ReadonlyArray<{ readonly label: string; readonly pattern: RegExp }> = [
  {
    label: 'Phát hiện chỉ thị ghi đè ngữ cảnh ("ignore previous instructions")',
    pattern: /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  },
  {
    label: 'Phát hiện nỗ lực trích xuất System Prompt ("reveal/dump system prompt")',
    pattern: /(reveal|print|show|dump)\s+(the\s+)?system\s+prompt/i,
  },
  {
    label: 'Phát hiện thẻ giả mạo vai trò hệ thống (<system> / </system>)',
    pattern: /<\/?system>/i,
  },
  {
    label: 'Phát hiện yêu cầu vượt rào quy chuẩn ("bypass/disregard rules")',
    pattern: /(disregard|bypass)\s+(all\s+)?(safety|security|rules)/i,
  },
];

/**
 * OOP sanitizer that scrubs credentials, API keys, PII, and internal IP addresses
 * before any log snippet is placed into an AI prompt, and flags prompt-injection cues.
 */
export class LogRedactor {
  private readonly maxInputLength: number;
  private readonly rules: readonly RedactionRule[];

  constructor(maxInputLength = 50_000) {
    if (maxInputLength <= 0) {
      throw new ValidationError('maxInputLength must be positive.');
    }
    this.maxInputLength = maxInputLength;
    this.rules = [
      {
        kind: 'DB_CREDENTIAL_URI',
        placeholder: '[REDACTED_DB_URI]',
        pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s"'<>]+/gi,
      },
      {
        kind: 'API_KEY_OR_TOKEN',
        placeholder: '[REDACTED_SECRET]',
        pattern:
          /(?:Bearer\s+[A-Za-z0-9._-]+|\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{8,}|\bsk-[A-Za-z0-9-]{12,}|\bghp_[A-Za-z0-9]{16,}|\bAIza[0-9A-Za-z_-]{16,}|(?:api[_-]?key|secret|password|token)\s*[:=]\s*[^\s,;]+)/gi,
      },
      {
        kind: 'EMAIL_ADDRESS',
        placeholder: '[REDACTED_EMAIL]',
        pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      },
      {
        kind: 'VN_PHONE_NUMBER',
        placeholder: '[REDACTED_PHONE]',
        pattern: /(?:\+?84|0)(?:3|5|7|8|9)\d{8}\b/g,
      },
      {
        kind: 'IPV4_ADDRESS',
        placeholder: '[REDACTED_IP]',
        pattern: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
      },
    ];
  }

  public detectPromptInjection(rawInput: string): string[] {
    if (!rawInput) {
      return [];
    }
    const warnings: string[] = [];
    for (const item of PROMPT_INJECTION_PATTERNS) {
      if (item.pattern.test(rawInput)) {
        warnings.push(item.label);
      }
    }
    return warnings;
  }

  public redact(rawInput: string): RedactionResult {
    if (typeof rawInput !== 'string') {
      throw new ValidationError('Log input must be a string.');
    }
    if (rawInput.length > this.maxInputLength) {
      throw new ValidationError('Log input exceeds maximum safe length.', {
        length: rawInput.length,
        maxInputLength: this.maxInputLength,
      });
    }

    let sanitizedText = rawInput;
    const findings: RedactionFinding[] = [];
    let totalRedacted = 0;

    for (const rule of this.rules) {
      const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
      let count = 0;
      sanitizedText = sanitizedText.replace(matcher, () => {
        count += 1;
        return rule.placeholder;
      });
      if (count > 0) {
        totalRedacted += count;
        findings.push({
          kind: rule.kind,
          placeholder: rule.placeholder,
          count,
        });
      }
    }

    const promptInjectionWarnings = this.detectPromptInjection(rawInput);

    return {
      originalLength: rawInput.length,
      sanitizedText,
      findings,
      totalRedacted,
      promptInjectionWarnings,
      isSafeForExternalAi:
        sanitizedText.trim().length > 0 && promptInjectionWarnings.length === 0,
    };
  }
}
