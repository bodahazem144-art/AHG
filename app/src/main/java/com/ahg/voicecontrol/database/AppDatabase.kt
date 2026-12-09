package com.ahg.voicecontrol.database

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "custom_commands")
data class CustomCommandEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val triggerPhrase: String,
    val actionsJson: String,
    val requiresConfirmation: Boolean,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "favorite_commands")
data class FavoriteCommandEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val phrase: String,
    val label: String,
    val usageCount: Int = 0
)

@Entity(tableName = "command_history")
data class CommandHistoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val utterance: String,
    val intentsSummary: String,
    val status: String,
    val responseText: String,
    val timestamp: Long = System.currentTimeMillis()
)

@Entity(tableName = "security_audit_logs")
data class SecurityAuditEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val severity: String,
    val description: String,
    val timestamp: Long = System.currentTimeMillis()
)

@Entity(tableName = "error_logs")
data class ErrorLogEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val module: String,
    val message: String,
    val timestamp: Long = System.currentTimeMillis()
)

@Dao
interface VoiceControlDao {
    @Query("SELECT * FROM custom_commands ORDER BY createdAt DESC")
    fun observeCustomCommands(): Flow<List<CustomCommandEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertCustomCommand(entity: CustomCommandEntity): Long

    @Query("DELETE FROM custom_commands WHERE id = :id")
    suspend fun deleteCustomCommand(id: Long)

    @Query("SELECT * FROM favorite_commands ORDER BY usageCount DESC")
    fun observeFavorites(): Flow<List<FavoriteCommandEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertFavorite(entity: FavoriteCommandEntity): Long

    @Query("SELECT * FROM command_history ORDER BY timestamp DESC LIMIT 200")
    fun observeHistory(): Flow<List<CommandHistoryEntity>>

    @Insert
    suspend fun insertHistory(entity: CommandHistoryEntity)

    @Query("DELETE FROM command_history")
    suspend fun clearHistory()

    @Query("SELECT * FROM security_audit_logs ORDER BY timestamp DESC LIMIT 200")
    fun observeSecurityLogs(): Flow<List<SecurityAuditEntity>>

    @Insert
    suspend fun insertSecurityLog(entity: SecurityAuditEntity)

    @Query("DELETE FROM security_audit_logs")
    suspend fun clearSecurityLogs()

    @Insert
    suspend fun insertErrorLog(entity: ErrorLogEntity)

    @Query("DELETE FROM custom_commands")
    suspend fun clearCustomCommands()

    @Query("DELETE FROM favorite_commands")
    suspend fun clearFavorites()

    @Query("DELETE FROM error_logs")
    suspend fun clearErrors()
}

@Database(
    entities = [
        CustomCommandEntity::class,
        FavoriteCommandEntity::class,
        CommandHistoryEntity::class,
        SecurityAuditEntity::class,
        ErrorLogEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun voiceControlDao(): VoiceControlDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getInstance(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "ahg_voice_control_offline.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
