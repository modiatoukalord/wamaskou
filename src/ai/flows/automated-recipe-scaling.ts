'use server';

/**
 * @fileOverview This file defines a Genkit flow for automatically scaling recipe ingredient quantities based on the desired batch size.
 *
 * - scaleRecipe - A function that scales recipe ingredient quantities.
 * - ScaleRecipeInput - The input type for the scaleRecipe function.
 * - ScaleRecipeOutput - The return type for the scaleRecipe function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ScaleRecipeInputSchema = z.object({
  recipe: z
    .string()
    .describe('The recipe to scale, including ingredients and quantities.'),
  batchSize: z
    .number()
    .describe('The desired batch size for the recipe, must be a positive number.'),
});
export type ScaleRecipeInput = z.infer<typeof ScaleRecipeInputSchema>;

const ScaleRecipeOutputSchema = z.object({
  scaledRecipe: z
    .string()
    .describe('The scaled recipe with adjusted ingredient quantities.'),
});
export type ScaleRecipeOutput = z.infer<typeof ScaleRecipeOutputSchema>;

export async function scaleRecipe(input: ScaleRecipeInput): Promise<ScaleRecipeOutput> {
  return scaleRecipeFlow(input);
}

const prompt = ai.definePrompt({
  name: 'scaleRecipePrompt',
  input: {schema: ScaleRecipeInputSchema},
  output: {schema: ScaleRecipeOutputSchema},
  prompt: `You are an expert baker specializing in scaling recipes.  A baker will provide a recipe and a desired batch size, and you will respond with a new recipe scaled appropriately for the new batch size.  Consider the units of measure and maintain them.

Recipe: {{{recipe}}}
Batch Size: {{{batchSize}}}`,
});

const scaleRecipeFlow = ai.defineFlow(
  {
    name: 'scaleRecipeFlow',
    inputSchema: ScaleRecipeInputSchema,
    outputSchema: ScaleRecipeOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
