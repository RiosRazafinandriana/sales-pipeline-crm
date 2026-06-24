import express from 'express';
import cors from 'cors'

import roleController from './controllers/roleController.js';
import leadsCvQualifierController from './controllers/leadsCvQualifierController.js'
import leadsCvBruteController from './controllers/leadsCvBruteController.js'
import devisController from './controllers/devisController.js'

const app = express();

app.use(cors())
app.use(express.json());

app.use('/api/roles', roleController);
app.use('/api/leadscvqualifier', leadsCvQualifierController)
app.use('/api/leadscvbrute', leadsCvBruteController)
app.use('/api/devis', devisController)

export default app;