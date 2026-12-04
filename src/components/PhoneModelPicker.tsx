import { useMemo, useState } from 'react';
import { Search, Smartphone } from 'lucide-react';
import {
  DEFAULT_PHONE_MODEL_ID,
  getPhoneCaseModel,
  PHONE_BRANDS,
  PHONE_CASE_MODELS,
  type PhoneBrandId,
  type PhoneFormFactor,
} from '../data/phoneCatalog';

interface PhoneModelPickerProps {
  selectedModelId?: string;
  onSelectModel: (modelId: string) => void;
  compact?: boolean;
}

const FORM_LABEL: Record<PhoneFormFactor, string> = {
  bar: 'Bar',
  flip: 'Flip',
  fold: 'Fold',
};

export function PhoneModelPicker({
  selectedModelId,
  onSelectModel,
  compact = false,
}: PhoneModelPickerProps) {
  const activeSpec = useMemo(
    () => getPhoneCaseModel(selectedModelId || DEFAULT_PHONE_MODEL_ID),
    [selectedModelId],
  );
  const [activeBrand, setActiveBrand] = useState<PhoneBrandId>(activeSpec.brand);
  const [query, setQuery] = useState('');

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return PHONE_CASE_MODELS.filter((m) =>
        m.name.toLowerCase().includes(q),
      );
    }
    return PHONE_CASE_MODELS.filter((m) => m.brand === activeBrand);
  }, [activeBrand, query]);

  return (
    <div className="p-2.5 sm:p-3 rounded-xl bg-[#0B0C10] border border-[#262A38] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Smartphone className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
          <span className="text-xs font-semibold text-[#F5F5F0] truncate">
            {activeSpec.name}
          </span>
          <span className="text-[10px] font-mono-tabular text-[#8F93A2] shrink-0">
            · {FORM_LABEL[activeSpec.formFactor]}
          </span>
        </div>
        <span className="text-[10px] font-mono-tabular text-[#D4AF37] shrink-0">
          128 Models
        </span>
      </div>

      {/* Search bar across all 128 devices */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#7A8094] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 128 phones (e.g. Z Flip7, iPhone 17, Fold, Razr)..."
          className="w-full pl-8 pr-3 py-1.5 min-h-[34px] text-xs bg-[#12141C] text-[#F5F5F0] placeholder:text-[#6E7385] border border-[#252936] rounded-lg focus:outline-none focus:border-[#D4AF37]"
        />
      </div>

      {/* 12 Brand Selector Strip */}
      {!query.trim() && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {PHONE_BRANDS.map((brand) => {
            const isBrand = activeBrand === brand.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => setActiveBrand(brand.id)}
                className={`px-2.5 min-h-[32px] text-[11px] font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isBrand
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#12141C] text-[#9AA0B0] border-[#242836] hover:text-[#F5F5F0]'
                }`}
              >
                {brand.label} ({brand.count})
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable Model Selector Grid */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-1.5 overflow-y-auto pr-0.5 ${
          compact ? 'max-h-40' : 'max-h-48'
        }`}
      >
        {filteredModels.length === 0 ? (
          <p className="col-span-full text-center py-4 text-xs text-[#8F93A2]">
            No phone models matched &ldquo;{query}&rdquo;.
          </p>
        ) : (
          filteredModels.map((model) => {
            const isSelected = activeSpec.id === model.id;
            return (
              <button
                key={model.id}
                type="button"
                onClick={() => {
                  setActiveBrand(model.brand);
                  onSelectModel(model.id);
                }}
                className={`px-2.5 py-2 min-h-[38px] rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#2563EB]/25 border-[#D4AF37] text-[#F5F5F0]'
                    : 'bg-[#12141C] border-[#242836] text-[#D8DCE6] hover:border-[#6C7388]'
                }`}
              >
                <span className="text-[11px] font-semibold truncate">
                  {model.name}
                </span>
                <span
                  className={`text-[10px] font-mono-tabular shrink-0 ${
                    isSelected ? 'text-[#D4AF37]' : 'text-[#8F93A2]'
                  }`}
                >
                  {FORM_LABEL[model.formFactor]}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
