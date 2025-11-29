import { RecipeScaler } from './recipe-scaler';
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function RecipesPage() {
  return (
    <div className="space-y-6">
       <div className="flex items-center gap-4">
          <Button asChild variant="outline" size="icon" className="bg-white/80">
              <Link href="/">
                  <ArrowLeft className="h-4 w-4" />
                  <span className="sr-only">Retour</span>
              </Link>
          </Button>
          <h1 className="text-3xl font-headline font-bold tracking-tight text-stone-800">Mise à l'échelle des recettes</h1>
      </div>
      <RecipeScaler />
    </div>
  );
}
