package com.avoenix.app.backup

import com.avoenix.app.vars.*
import com.avoenix.app.core.VarDecl
import com.avoenix.app.core.VarType
import org.junit.Assert.*
import org.junit.Test

class VariablesBackupTest {
    private val globals = listOf(GlobalVar(VarDecl("count", VarType.NUMBER, "0"), VarState("12")), GlobalVar(VarDecl("pin", initial = "1", sensitive = true), VarState("9999")))

    private fun withVars() = BackupContent(BackupKind.FULL, listOf(Fixtures.flow("a")), emptyMap(), VarTransfer.export(globals))

    @Test fun `a backup with variables round trips and is written as version 2`() {
        val parsed = AvxCodec.read(AvxCodec.build(withVars(), "0.0.4", 1))
        assertEquals(2, parsed.manifest.formatVersion)
        assertTrue(BackupCategory.VARIABLES in parsed.manifest.categories)
        val back = parsed.variables!!.associateBy { it.decl.name }
        assertEquals("12", back.getValue("count").state.value); assertEquals("", back.getValue("pin").state.value)
    }

    @Test fun `a backup without variables stays version 1 so older apps can open it`() {
        val parsed = AvxCodec.read(AvxCodec.build(BackupContent(BackupKind.FULL, listOf(Fixtures.flow("a")), emptyMap()), "0.0.4", 1))
        assertEquals(1, parsed.manifest.formatVersion); assertNull(parsed.variables)
        assertFalse(BackupCategory.VARIABLES in parsed.manifest.categories)
    }
}
