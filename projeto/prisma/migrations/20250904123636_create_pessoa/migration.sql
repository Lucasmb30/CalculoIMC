/*
  Warnings:

  - You are about to drop the `pessoas` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE `pessoas`;

-- CreateTable
CREATE TABLE `pessoa` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(191) NOT NULL,
    `idade` INTEGER NULL,
    `peso` DECIMAL(5, 2) NOT NULL,
    `altura` DECIMAL(3, 2) NULL,
    `bmi` DECIMAL(5, 2) NULL,
    `bmiCategoria` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
