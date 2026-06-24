import { Router } from "express"
import * as employeeService from '../services/employeeService.js'

const router = Router()

router.get('/count', async (req, res) => {
    try {
        const data = await employeeService.getComCount()

        return res.status(200).json({
            success: true,
            data: data
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        })
    }
})

export default router