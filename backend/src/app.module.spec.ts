import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { SUPABASE_CLIENT } from './config/supabase.providers';

describe('AppModule', () => {
  it('résout le graphe complet des dépendances Nest', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SUPABASE_CLIENT)
      .useValue({})
      .compile();

    await moduleRef.close();
  });
});
