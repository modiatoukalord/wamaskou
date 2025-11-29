'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { scaleRecipe } from '@/ai/flows/automated-recipe-scaling';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';

const formSchema = z.object({
  recipe: z.string().min(20, {
    message: 'Veuillez saisir une recette d\'au moins 20 caractères.',
  }),
  batchSize: z.coerce.number().positive({
    message: 'La taille du lot doit être un nombre positif.',
  }),
});

const defaultRecipe = `Cookies aux pépites de chocolat classiques
Rendement original : 24 cookies

- 1 tasse (2 bâtonnets) de beurre non salé, ramolli
- 3/4 tasse de sucre granulé
- 3/4 tasse de cassonade tassée
- 2 gros œufs
- 1 cuillère à café d'extrait de vanille
- 2 1/4 tasses de farine tout usage
- 1 cuillère à café de bicarbonate de soude
- 1/2 cuillère à café de sel
- 2 tasses de pépites de chocolat mi-sucré`;

export function RecipeScaler() {
  const [scaledRecipe, setScaledRecipe] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      recipe: defaultRecipe,
      batchSize: 48,
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    setScaledRecipe('');
    setError(null);
    try {
      const result = await scaleRecipe(values);
      setScaledRecipe(result.scaledRecipe);
    } catch (e) {
      setError('Une erreur s\'est produite lors de la mise à l\'échelle de la recette. Veuillez réessayer.');
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <Card className="bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="font-headline text-stone-800">Mettre votre recette à l'échelle</CardTitle>
          <CardDescription className="text-stone-600">Entrez votre recette et la taille de lot souhaitée. Notre IA s'occupe des calculs.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="recipe"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-stone-700">Recette Originale</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Collez votre recette ici..." className="min-h-[250px] font-code text-sm bg-white/90" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="batchSize"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-stone-700">Taille de lot souhaitée (ex: 48 cookies)</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="Entrer la nouvelle taille du lot" className="bg-white/90" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {isLoading ? 'Mise à l\'échelle...' : 'Mettre la recette à l\'échelle'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      
      <Card className="flex flex-col bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="font-headline text-stone-800">Recette à l'échelle</CardTitle>
          <CardDescription className="text-stone-600">Votre recette ajustée apparaîtra ici.</CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          {isLoading && (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <Loader2 className="mr-2 h-8 w-8 animate-spin" />
              <span>L'IA cuisine...</span>
            </div>
          )}
          {error && <div className="text-destructive">{error}</div>}
          {scaledRecipe && (
            <div className="prose max-w-none">
              <pre className="whitespace-pre-wrap font-code text-sm bg-stone-100/80 p-4 rounded-md text-stone-800">{scaledRecipe}</pre>
            </div>
          )}
          {!isLoading && !scaledRecipe && !error && (
             <div className="flex items-center justify-center h-full text-center text-muted-foreground p-8 border-2 border-dashed rounded-lg">
                <p>Votre nouvelle recette vous attend !</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
