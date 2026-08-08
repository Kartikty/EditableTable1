import React, { useState, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import TaskDetails from './pages/TaskDetails'

const API_URL = 'https://jsonplaceholder.typicode.com'

const App = () => {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchTasks = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/todos?_limit=10`)
      if (!res.ok) throw new Error('Failed to fetch tasks')
      const data = await res.json()
      setTasks(data)
    } catch (err) {
      setError(err.message || 'Something went wrong while loading tasks')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTasks()
  }, [])

  const addTask = async (title) => {
    const res = await fetch(`${API_URL}/todos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        completed: false,
        userId: 1,
      }),
    })
    if (!res.ok) throw new Error('Failed to add task')
    const data = await res.json()

    // jsonplaceholder always returns id: 201 for new posts, so we
    // generate a unique local id to keep the list state consistent
    const newTask = {
      ...data,
      id: Date.now(),
    }
    setTasks((prev) => [newTask, ...prev])
  }

  const toggleTaskComplete = async (task) => {
    const updatedCompleted = !task.completed

    // optimistic update
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed: updatedCompleted } : t))
    )

    try {
      const res = await fetch(`${API_URL}/todos/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: updatedCompleted }),
      })
      if (!res.ok) throw new Error('Failed to update task')
    } catch (err) {
      // rollback on failure
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completed: task.completed } : t))
      )
      throw err
    }
  }

  const deleteTask = async (taskId) => {
    const previousTasks = tasks
    setTasks((prev) => prev.filter((t) => t.id !== taskId))

    try {
      const res = await fetch(`${API_URL}/todos/${taskId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed to delete task')
    } catch (err) {
      setTasks(previousTasks)
      throw err
    }
  }

  return (
    <div>
      <Routes>
        <Route
          path="/"
          element={
            <Home
              tasks={tasks}
              loading={loading}
              error={error}
              fetchTasks={fetchTasks}
              addTask={addTask}
              toggleTaskComplete={toggleTaskComplete}
              deleteTask={deleteTask}
            />
          }
        />
        <Route
          path="/tasks/:id"
          element={<TaskDetails tasks={tasks} deleteTask={deleteTask} />}
        />
      </Routes>
    </div>
  )
}

export default App