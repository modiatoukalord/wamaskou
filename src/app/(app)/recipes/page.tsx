import { RecipeScaler } from './recipe-scaler';

export default function RecipesPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-headline font-bold tracking-tight">Mise à l'échelle automatique des recettes</h1>
      </div>
      <RecipeScaler />
    </div>
  );
}
