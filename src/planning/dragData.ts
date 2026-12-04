/** How a block dragged from the planning list is carried to the day */
export const blockData = 'application/x-daily-journ-block'

/** The id of the block being dropped, or empty when something else is */
export const droppedBlock = (data: DataTransfer) => data.getData(blockData)

export const carriesBlock = (data: DataTransfer) => data.types.includes(blockData)
