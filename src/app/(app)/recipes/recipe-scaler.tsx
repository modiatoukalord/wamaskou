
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
    message: 'Please enter a recipe with at least 20 characters.',
  }),
  batchSize: z.coerce.number().positive({
    message: 'Batch size must be a positive number.',
  }),
});

const defaultRecipe = `Classic Chocolate Chip Cookies
Original Yield: 24 cookies

- 1 cup (2 sticks) unsalted butter, softened
- 3/4 cup granulated sugar
- 3/4 cup packed brown sugar
- 2 large eggs
- 1 teaspoon vanilla extract
- 2 1/4 cups all-purpose flour
- 1 teaspoon baking soda
- 1/2 teaspoon salt
- 2 cups semi-sweet chocolate chips`;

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
      setError('An error occurred while scaling the recipe. Please try again.');
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Scale Your Recipe</CardTitle>
          <CardDescription>Enter your recipe and the desired batch size. Our AI will handle the math.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="recipe"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Original Recipe</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Paste your recipe here..." className="min-h-[250px] font-code text-sm" {...field} />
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
                    <FormLabel>Desired Batch Size (e.g., 48 cookies)</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="Enter new batch size" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {isLoading ? 'Scaling...' : 'Scale Recipe'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      
      <Card className="flex flex-col">
        <CardHeader>
          <CardTitle className="font-headline">Scaled Recipe</CardTitle>
          <CardDescription>Your adjusted recipe will appear here.</CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          {isLoading && (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <Loader2 className="mr-2 h-8 w-8 animate-spin" />
              <span>AI is baking...</span>
            </div>
          )}
          {error && <div className="text-destructive">{error}</div>}
          {scaledRecipe && (
            <div className="prose dark:prose-invert max-w-none">
              <pre className="whitespace-pre-wrap font-code text-sm bg-muted p-4 rounded-md">{scaledRecipe}</pre>
            </div>
          )}
          {!isLoading && !scaledRecipe && !error && (
             <div className="flex items-center justify-center h-full text-center text-muted-foreground p-8 border-2 border-dashed rounded-lg">
                <p>Your new recipe awaits!</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
