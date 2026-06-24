import * as employeeRepository from "../repositories/employeeRepository.js"

export const getComCount = async () => {
    const comCount = await employeeRepository.getComCount()

    return comCount
}