import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SUPPORTED_LANGUAGES, type Language } from "@/lib/languageUtils";
import { Globe, AlertTriangle } from "lucide-react";

interface LanguageSelectorProps {
  value: string;
  onChange: (value: string) => void;
  detectedLanguage?: string;
}

export function LanguageSelector({ value, onChange, detectedLanguage }: LanguageSelectorProps) {
  const selectedLanguage = SUPPORTED_LANGUAGES.find(lang => lang.code === value);
  const isUnsupported = selectedLanguage && !selectedLanguage.supported;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Globe className="w-4 h-4 text-muted-foreground" />
        <label className="text-sm font-medium text-foreground">Language</label>
        {detectedLanguage && detectedLanguage !== value && (
          <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded">
            Detected: {SUPPORTED_LANGUAGES.find(l => l.code === detectedLanguage)?.name || detectedLanguage}
          </span>
        )}
      </div>
      
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full bg-background">
          <SelectValue placeholder="Select a language" />
        </SelectTrigger>
        <SelectContent className="bg-popover z-50">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <SelectItem 
              key={lang.code} 
              value={lang.code}
              className="cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span>{lang.name}</span>
                <span className="text-muted-foreground">({lang.nativeName})</span>
                {!lang.supported && (
                  <span className="text-xs text-amber-500 ml-1">(Limited)</span>
                )}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Warning message for unsupported languages */}
      {isUnsupported && (
        <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
          <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-sm text-amber-500">
            {selectedLanguage.notSupportedMessage}
          </p>
        </div>
      )}
    </div>
  );
}
