import { Router } from 'express';
import * as roleService from '../services/roleService.js';

const router = Router();

// Endpoint : GET http://localhost:3000/api/roles
router.get('/', async (req, res) => {
  try {
    const data = await roleService.getAllRoles();
    
    return res.status(200).json({
      success: true,
      data: data
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;