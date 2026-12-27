/** Lets people keep to themselves where they are. */

interface CitySwitchProps { city: string; isShown: boolean; onChange: (isShown: boolean) => void }

export function CitySwitch({ city, isShown, onChange }: CitySwitchProps) {
  return (
    <div className="studio-options">
      <label className="studio-switch"><input type="checkbox" checked={isShown} onChange={e => onChange(e.target.checked)} /> Show my city ({city}): its name and its lights</label>
    </div>
  );
}
