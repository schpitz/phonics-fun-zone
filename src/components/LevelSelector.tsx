interface LevelOption<T extends string | number> {
  value: T;
  label: string;
  icon?: string;
}

interface LevelSelectorProps<T extends string | number> {
  value: T;
  onChange: (value: T) => void;
  levels: readonly LevelOption<T>[];
}

export const LevelSelector = <T extends string | number>({ value, onChange, levels }: LevelSelectorProps<T>) => (
  <div className="mt-4 flex flex-col items-center gap-2">
    <p className="text-sm font-bold text-muted-foreground">Choose Difficulty</p>
    <div
      className={`flex justify-center gap-1.5 bg-muted/50 p-2 rounded-2xl w-full ${
        levels.length <= 3 ? "max-w-xs" : "max-w-md"
      }`}
    >
      {levels.map((d) => (
        <button
          key={d.value}
          onClick={() => onChange(d.value)}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl font-bold transition-all ${
            levels.length <= 3 ? "text-xs" : "text-[10px] sm:text-xs"
          } ${
            value === d.value
              ? "bg-primary text-primary-foreground shadow-button scale-105"
              : "bg-card text-muted-foreground hover:bg-card/80"
          }`}
        >
          {d.icon && <span className={levels.length <= 3 ? "text-lg" : "text-sm sm:text-lg"}>{d.icon}</span>}
          <span>{d.label}</span>
        </button>
      ))}
    </div>
  </div>
);
