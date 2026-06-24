import { Router } from 'express'
import * as leadsCvQualifierService from '../services/leadsCvQualifierService.js'

const router = Router()

router.get('/', async (req,res) => {
    try {
        const data = await leadsCvQualifierService.getAllLeadsCvQualifier()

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