import express from 'express';
import roleController from './controllers/roleController.js';

const app = express();

app.use(express.json());

app.use('/api/roles', roleController);

export default app;